package com.jarlume.common.exception;

/** Something this needs, such as the email service, is not working right now (503). */
public class UnavailableException extends RuntimeException {
    public UnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
