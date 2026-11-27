
import { Client, type IMessage } from '@stomp/stompjs'

export interface ExamNotification {
    examId: number
    examTitle: string
    eventType: string
    message: string
    timestamp: string
}

export interface ExamSubmissionNotification {
    examId: number
    examTitle: string
    attemptId: number
    studentId: number
    studentName: string
    score: number
    submittedAt: string
    eventType: string
    message: string
}

export interface ExamProgressNotification {
    examId: number
    examTitle: string
    attemptId: number
    studentId: number
    studentName: string
    answeredQuestions: number
    totalQuestions: number
    completionPercentage: number
    timestamp: string
    eventType: string
    message: string
}

export interface ExamMonitoringOptions {
    examId: number
    token: string

    onExamUpdate: (
        notification: ExamNotification,
    ) => void

    onSubmission: (
        notification: ExamSubmissionNotification,
    ) => void

    onProgress?: (
        notification: ExamProgressNotification,
    ) => void

    onConnectionChange?: (
        connected: boolean,
    ) => void

    onError?: (
        message: string,
    ) => void
}

/*
 * Connect to the same origin as the frontend.
 *
 * Development:
 * ws://localhost:5173/ws
 *
 * Vite proxies /ws to:
 * http://127.0.0.1:8081
 *
 * Production:
 * The reverse proxy must forward /ws
 * to the Spring Boot WebSocket endpoint.
 *
 * VITE_WS_URL can override this when needed.
 */
function getWebSocketUrl(): string {
    const configuredUrl =
        import.meta.env.VITE_WS_URL?.trim()

    const url = new URL(
        configuredUrl || '/ws',
        window.location.origin,
    )

    if (
        url.protocol === 'https:' ||
        url.protocol === 'wss:'
    ) {
        url.protocol = 'wss:'
    } else {
        url.protocol = 'ws:'
    }

    url.hash = ''

    return url.toString()
}

const WEBSOCKET_URL = getWebSocketUrl()

export function connectToExamMonitoring({
    examId,
    token,
    onExamUpdate,
    onSubmission,
    onProgress,
    onConnectionChange,
    onError,
}: ExamMonitoringOptions): () => void {

    if (
        !Number.isInteger(examId) ||
        examId <= 0
    ) {
        throw new Error(
            'A valid examination ID is required',
        )
    }

    const jwt = token
        .replace(/^Bearer\s+/i, '')
        .trim()

    if (!jwt) {
        throw new Error(
            'Authentication token is required',
        )
    }

    let stopped = false

    if (import.meta.env.DEV) {
        console.info(
            '[ExamSphere Monitoring] Connecting',
            {
                examId,
                url: WEBSOCKET_URL,
            },
        )
    }

    const handleMessage = <T>(
        message: IMessage,
        callback: (notification: T) => void,
    ) => {
        try {
            const notification =
                JSON.parse(message.body) as T

            callback(notification)
        } catch {
            onError?.(
                'Unable to process a monitoring notification',
            )
        }
    }

    const client = new Client({
        brokerURL: WEBSOCKET_URL,

        connectHeaders: {
            Authorization: `Bearer ${jwt}`,
        },

        reconnectDelay: 5000,

        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        onConnect: () => {
            if (stopped) {
                return
            }

            client.subscribe(
                `/topic/exams/${examId}`,
                (message) => {
                    handleMessage<ExamNotification>(
                        message,
                        onExamUpdate,
                    )
                },
            )

            client.subscribe(
                `/topic/exams/${examId}/submissions`,
                (message) => {
                    handleMessage<ExamSubmissionNotification>(
                        message,
                        onSubmission,
                    )
                },
            )

            if (onProgress) {
                client.subscribe(
                    `/topic/exams/${examId}/progress`,
                    (message) => {
                        handleMessage<ExamProgressNotification>(
                            message,
                            onProgress,
                        )
                    },
                )
            }

            if (import.meta.env.DEV) {
                console.info(
                    '[ExamSphere Monitoring] STOMP connected',
                    {
                        examId,
                    },
                )
            }

            onConnectionChange?.(true)
        },

        onStompError: (frame) => {
            if (stopped) {
                return
            }

            const message =
                frame.headers.message ||
                'WebSocket authentication or subscription error'

            console.error(
                '[ExamSphere Monitoring] STOMP error:',
                message,
            )

            onError?.(message)
        },

        onWebSocketError: (event) => {
            if (stopped) {
                return
            }

            console.error(
                '[ExamSphere Monitoring] WebSocket error:',
                {
                    url: WEBSOCKET_URL,
                    event,
                },
            )

            onError?.(
                'Unable to connect to the monitoring server',
            )
        },

        onWebSocketClose: (event) => {
            if (stopped) {
                return
            }

            if (import.meta.env.DEV) {
                console.warn(
                    '[ExamSphere Monitoring] WebSocket closed',
                    {
                        code: event.code,
                        reason: event.reason,
                        wasClean: event.wasClean,
                    },
                )
            }

            onConnectionChange?.(false)
        },

        onDisconnect: () => {
            if (!stopped) {
                onConnectionChange?.(false)
            }
        },
    })

    client.activate()

    return () => {
        stopped = true
        void client.deactivate()
    }
}
