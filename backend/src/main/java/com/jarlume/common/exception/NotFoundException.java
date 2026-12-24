package com.jarlume.common.exception;

/** 404. Also used when a record exists but belongs to another user, so we never reveal it exists. */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
