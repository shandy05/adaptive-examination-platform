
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

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost:8080/api'

function getWebSocketUrl(): string {

    const url = new URL(
        API_BASE_URL,
        window.location.origin,
    )

    // Remove the REST API suffix while preserving
    // any optional reverse-proxy base path.
    url.pathname =
        url.pathname
            .replace(/\/api\/?$/, '')
            .replace(/\/$/, '') + '/ws'

    // Match the WebSocket security protocol
    // to the HTTP protocol.
    url.protocol =
        url.protocol === 'https:' ? 'wss:' : 'ws:'

    url.search = ''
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

    if (!Number.isInteger(examId) || examId <= 0) {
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

            // Examination lifecycle notifications
            client.subscribe(
                `/topic/exams/${examId}`,
                (message) => {
                    handleMessage<ExamNotification>(
                        message,
                        onExamUpdate,
                    )
                },
            )

            // Student submission notifications
            client.subscribe(
                `/topic/exams/${examId}/submissions`,
                (message) => {
                    handleMessage<ExamSubmissionNotification>(
                        message,
                        onSubmission,
                    )
                },
            )

            // Student answer progress notifications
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

            onConnectionChange?.(true)
        },

        onStompError: (frame) => {
            if (stopped) {
                return
            }

            onError?.(
                frame.headers.message ||
                'WebSocket authentication or subscription error',
            )
        },

        onWebSocketError: () => {
            if (!stopped) {
                onError?.(
                    'Unable to connect to the monitoring server',
                )
            }
        },

        onWebSocketClose: () => {
            if (!stopped) {
                onConnectionChange?.(false)
            }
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
