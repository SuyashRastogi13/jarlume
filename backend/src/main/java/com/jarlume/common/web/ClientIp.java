package com.jarlume.common.web;

import jakarta.servlet.http.HttpServletRequest;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.HexFormat;

/**
 * The caller's network address, for the limits per network.
 *
 * On Render every request comes through Cloudflare, which writes the real address into CF-Connecting-IP
 * and does not let the caller choose it. X-Forwarded-For is only added to, so its first part can be
 * whatever the caller made up; it is used only when the first header is missing. Without either (local
 * runs), the socket's address is used.
 */
public final class ClientIp {

    private ClientIp() {
    }

    public static String of(HttpServletRequest request) {
        String address = clean(request.getHeader("CF-Connecting-IP"));
        if (address == null && request.getHeader("X-Forwarded-For") != null) {
            address = clean(request.getHeader("X-Forwarded-For").split(",", 2)[0]);
        }
        return address == null ? request.getRemoteAddr() : address;
    }

    /** Null for anything that is not an address. One IPv6 customer has a whole /64 of them, which counts as one. */
    private static String clean(String text) {
        // Only digits, letters a to f, dots and colons, so that this never looks up a name.
        if (text == null || !text.strip().matches("[0-9.]{7,15}|(?=.*:)[0-9a-fA-F:.]{2,45}")) return null;
        try {
            InetAddress address = InetAddress.getByName(text.strip());
            return address instanceof Inet6Address ? HexFormat.of().formatHex(address.getAddress(), 0, 8) : address.getHostAddress();
        } catch (UnknownHostException e) {
            return null;
        }
    }
}
