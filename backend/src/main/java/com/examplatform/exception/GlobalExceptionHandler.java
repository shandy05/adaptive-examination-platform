
package com.examplatform.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;

import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

        private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

        @ExceptionHandler(ResponseStatusException.class)
        public ResponseEntity<Map<String, String>> handleResponseStatus(
                        ResponseStatusException exception) {

                String message = exception.getReason() != null
                                ? exception.getReason()
                                : "Request failed";

                return ResponseEntity
                                .status(exception.getStatusCode())
                                .body(Map.of(
                                                "error", exception.getStatusCode().toString(),
                                                "message", message));
        }

        @ExceptionHandler(MethodArgumentNotValidException.class)
        public ResponseEntity<Map<String, String>> handleValidationErrors(
                        MethodArgumentNotValidException exception) {

                String message = exception.getBindingResult()
                                .getFieldErrors()
                                .stream()
                                .findFirst()
                                .map(error -> error.getDefaultMessage())
                                .orElse("Request validation failed");

                return ResponseEntity.badRequest()
                                .body(Map.of(
                                                "error", "Bad Request",
                                                "message", message));
        }

        @ExceptionHandler(HttpMessageNotReadableException.class)
        public ResponseEntity<Map<String, String>> handleUnreadableRequest(
                        HttpMessageNotReadableException exception) {

                return ResponseEntity.badRequest()
                                .body(Map.of(
                                                "error", "Bad Request",
                                                "message", "Request body is missing or contains invalid JSON"));
        }

        @ExceptionHandler(AccessDeniedException.class)
        public ResponseEntity<Map<String, String>> handleAccessDenied(
                        AccessDeniedException exception) {

                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                                .body(Map.of(
                                                "error", "Forbidden",
                                                "message", "You do not have permission to perform this action"));
        }

        @ExceptionHandler(IllegalArgumentException.class)
        public ResponseEntity<Map<String, String>> handleBadRequest(
                        IllegalArgumentException exception) {

                String message = exception.getMessage() != null
                                ? exception.getMessage()
                                : "Invalid request";

                return ResponseEntity.badRequest()
                                .body(Map.of(
                                                "error", "Bad Request",
                                                "message", message));
        }

        @ExceptionHandler(Exception.class)
        public ResponseEntity<Map<String, String>> handleGeneralException(
                        Exception exception) {

                log.error("Unhandled application exception", exception);

                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                                .body(Map.of(
                                                "error", "Internal Server Error",
                                                "message", "An unexpected error occurred"));
        }
}
