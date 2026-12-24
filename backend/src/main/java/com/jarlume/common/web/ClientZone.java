package com.jarlume.common.web;

import java.time.ZoneId;

/**
 * A controller parameter of this type receives the person's time zone from the "X-Timezone"
 * header (e.g. Asia/Kolkata). Needed so "today" means their today, not the server's.
 *
 * It is a type of its own on purpose: Spring fills a plain ZoneId parameter with the
 * server's zone before it asks any resolver of ours.
 *
 * @param id null if the header is missing or not a time zone
 */
public record ClientZone(ZoneId id) {
}
