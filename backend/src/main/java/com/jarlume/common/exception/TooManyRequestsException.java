package com.jarlume.common.exception;

/** 429, e.g. a user sent too many AI requests in the last hour. */
public class TooManyRequestsException extends RuntimeException {
    public TooManyRequestsException(String message) {
        super(message);
    }
}
