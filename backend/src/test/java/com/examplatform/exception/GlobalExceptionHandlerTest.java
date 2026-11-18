
package com.examplatform.exception;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;

import org.springframework.security.access.AccessDeniedException;

import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
    }

    @Test
    void handleResponseStatusShouldPreserveStatusAndMessage() {

        ResponseStatusException exception = new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Exam not found");

        ResponseEntity<Map<String, String>> response = handler.handleResponseStatus(exception);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertEquals("404 NOT_FOUND", response.getBody().get("error"));
        assertEquals("Exam not found", response.getBody().get("message"));
    }

    @Test
    void handleResponseStatusShouldUseFallbackMessageWhenReasonIsNull() {

        ResponseStatusException exception = new ResponseStatusException(
                HttpStatus.BAD_REQUEST);

        ResponseEntity<Map<String, String>> response = handler.handleResponseStatus(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Request failed", response.getBody().get("message"));
    }

    @Test
    void handleValidationErrorsShouldReturnBadRequest() {

        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "registerRequest");

        bindingResult.addError(
                new FieldError(
                        "registerRequest",
                        "email",
                        "Please provide a valid email address"));

        MethodArgumentNotValidException exception = new MethodArgumentNotValidException(
                null,
                bindingResult);

        ResponseEntity<Map<String, String>> response = handler.handleValidationErrors(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Bad Request", response.getBody().get("error"));
        assertEquals(
                "Please provide a valid email address",
                response.getBody().get("message"));
    }

    @Test
    void handleValidationErrorsShouldUseFallbackWhenNoErrorsExist() {

        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "request");

        MethodArgumentNotValidException exception = new MethodArgumentNotValidException(
                null,
                bindingResult);

        ResponseEntity<Map<String, String>> response = handler.handleValidationErrors(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Request validation failed",
                response.getBody().get("message"));
    }

    @Test
    void handleUnreadableRequestShouldReturnBadRequest() {

        HttpInputMessage inputMessage = mock(HttpInputMessage.class);

        HttpMessageNotReadableException exception = new HttpMessageNotReadableException(
                "Invalid JSON",
                inputMessage);

        ResponseEntity<Map<String, String>> response = handler.handleUnreadableRequest(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Bad Request", response.getBody().get("error"));
        assertEquals(
                "Request body is missing or contains invalid JSON",
                response.getBody().get("message"));
    }

    @Test
    void handleAccessDeniedShouldReturnGenericForbiddenMessage() {

        AccessDeniedException exception = new AccessDeniedException("Internal authorization detail");

        ResponseEntity<Map<String, String>> response = handler.handleAccessDenied(exception);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertEquals("Forbidden", response.getBody().get("error"));
        assertEquals(
                "You do not have permission to perform this action",
                response.getBody().get("message"));

        assertFalse(
                response.getBody().get("message")
                        .contains("Internal authorization detail"));
    }

    @Test
    void handleBadRequestShouldReturnIllegalArgumentMessage() {

        IllegalArgumentException exception = new IllegalArgumentException("Invalid exam duration");

        ResponseEntity<Map<String, String>> response = handler.handleBadRequest(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Bad Request", response.getBody().get("error"));
        assertEquals("Invalid exam duration", response.getBody().get("message"));
    }

    @Test
    void handleBadRequestShouldUseFallbackWhenMessageIsNull() {

        IllegalArgumentException exception = new IllegalArgumentException((String) null);

        ResponseEntity<Map<String, String>> response = handler.handleBadRequest(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Invalid request", response.getBody().get("message"));
    }

    @Test
    void handleGeneralExceptionShouldReturnGenericInternalServerError() {

        Exception exception = new RuntimeException("Sensitive internal database detail");

        ResponseEntity<Map<String, String>> response = handler.handleGeneralException(exception);

        assertEquals(
                HttpStatus.INTERNAL_SERVER_ERROR,
                response.getStatusCode());

        assertEquals(
                "Internal Server Error",
                response.getBody().get("error"));

        assertEquals(
                "An unexpected error occurred",
                response.getBody().get("message"));

        assertFalse(
                response.getBody().get("message")
                        .contains("Sensitive internal database detail"));
    }
}
