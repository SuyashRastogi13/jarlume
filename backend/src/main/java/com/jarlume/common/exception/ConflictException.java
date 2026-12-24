package com.jarlume.common.exception;

/** 409, e.g. email already registered. */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
