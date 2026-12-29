package com.jarlume.common.exception;

import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * @RestControllerAdvice catches exceptions thrown anywhere in a controller or
 * service and turns them into a clean JSON ApiError, so controllers never need try/catch.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = new LinkedHashMap<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            fields.putIfAbsent(fe.getField(), fe.getDefaultMessage());
        }
        ex.getBindingResult().getGlobalErrors()
                .forEach(ge -> fields.putIfAbsent(ge.getObjectName(), ge.getDefaultMessage()));
        ApiError body = new ApiError(400, "Validation failed", "Some fields are invalid", fields, Instant.now());
        return ResponseEntity.badRequest().contentType(MediaType.APPLICATION_JSON).body(body);
    }

    /** The caller's mistake. Answered here so that it does not count as a problem of ours and email the owner. */
    @ExceptionHandler({InvalidParameterException.class, HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<ApiError> handleUnreadable(Exception ex) {
        return error(HttpStatus.BAD_REQUEST, "Request body or parameter has the wrong format");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    ResponseEntity<ApiError> handleMissingParam(MissingServletRequestParameterException ex) {
        return error(HttpStatus.BAD_REQUEST, "Missing required parameter '" + ex.getParameterName() + "'");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ApiError> handleMethod(HttpRequestMethodNotSupportedException ex) {
        return error(HttpStatus.METHOD_NOT_ALLOWED, "Method " + ex.getMethod() + " is not supported here");
    }

    @ExceptionHandler(BadRequestException.class)
    ResponseEntity<ApiError> handleBadRequest(BadRequestException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(BadCredentialsException.class)
    ResponseEntity<ApiError> handleBadCredentials(BadCredentialsException ex) {
        return error(HttpStatus.UNAUTHORIZED, "That email and password do not match");
    }

    @ExceptionHandler({NotFoundException.class, NoResourceFoundException.class})
    ResponseEntity<ApiError> handleNotFound(Exception ex) {
        String msg = ex instanceof NotFoundException ? ex.getMessage() : "Not found";
        return error(HttpStatus.NOT_FOUND, msg);
    }

    @ExceptionHandler(ConflictException.class)
    ResponseEntity<ApiError> handleConflict(ConflictException ex) {
        return error(HttpStatus.CONFLICT, ex.getMessage());
    }

    /** Two sign-ups with the same email at the same moment: the database lets only one through. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> handleClash(DataIntegrityViolationException ex) {
        return error(HttpStatus.CONFLICT, "This clashes with something already saved.");
    }

    @ExceptionHandler(ErrorResponseException.class)
    ResponseEntity<ApiError> handleOther(ErrorResponseException ex) {
        return error(HttpStatus.valueOf(ex.getStatusCode().value()), "This request can't be handled.");
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiError> handleForbidden(Exception ex) {
        return error(HttpStatus.FORBIDDEN, "You don't have access to this.");
    }

    @ExceptionHandler(TooManyRequestsException.class)
    ResponseEntity<ApiError> handleTooMany(TooManyRequestsException ex) {
        return error(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage());
    }

    /** The reason is logged as an error, which also tells the owner (see ErrorAlerts). */
    @ExceptionHandler(UnavailableException.class)
    ResponseEntity<ApiError> handleUnavailable(UnavailableException ex) {
        log.error("Something the website needs is not working", ex);
        return error(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
    }

    /** The person closed the page before the reply was finished. Nobody is left to answer. */
    @ExceptionHandler(AsyncRequestNotUsableException.class)
    void handleGone() {
    }

    /** Anything unexpected: log the details, but never send stack traces to the client. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> handleUnexpected(Exception ex) {
        // Spring's own refusals, such as a body that is not JSON, are the caller's mistake and not ours.
        if (ex instanceof ErrorResponse refused && refused.getStatusCode().is4xxClientError()) {
            return error(HttpStatus.valueOf(refused.getStatusCode().value()), "This request can't be handled.");
        }
        log.error("Unhandled error", ex);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong. Please try again.");
    }

    private ResponseEntity<ApiError> error(HttpStatus status, String message) {
        // Always JSON, also for a caller that asks for something else: refusing that would hide the real answer.
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(ApiError.of(status.value(), status.getReasonPhrase(), message));
    }
}
