package com.jarlume.common.exception;

/** 400 for business-rule errors that annotations can't express (e.g. wrong current password). */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
