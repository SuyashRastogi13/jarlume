package com.jarlume.auth.dto;

/**
 * A code is on its way to the email. The account does not exist yet.
 *
 * @param signup what to send back along with the code; only this browser gets it
 */
public record SignUpStarted(String signup) {
}
