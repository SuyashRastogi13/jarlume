package com.jarlume.common.web;

import org.springframework.core.MethodParameter;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.time.DateTimeException;
import java.time.ZoneId;

/** Turns the X-Timezone header into a ZoneId for ClientZone parameters. */
public class ClientZoneResolver implements HandlerMethodArgumentResolver {

    public static final String HEADER = "X-Timezone";

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.getParameterType() == ClientZone.class;
    }

    @Override
    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mav,
                                  NativeWebRequest request, WebDataBinderFactory binderFactory) {
        String header = request.getHeader(HEADER);
        try {
            return new ClientZone(header == null ? null : ZoneId.of(header.trim()));
        } catch (DateTimeException e) {
            return new ClientZone(null);
        }
    }
}
