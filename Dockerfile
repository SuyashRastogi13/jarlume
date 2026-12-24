# One image with the whole app: the website lies inside the Spring Boot jar and is
# served from the same address as the API.

# ---- 1. Build ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY backend/pom.xml .
RUN mvn -q -B dependency:go-offline
COPY backend/lombok.config .
COPY backend/src ./src
# Tests run in CI and locally against PostgreSQL; the image build skips them.
RUN mvn -q -B -DskipTests package

# ---- 2. Run ----
# Not the alpine one: drawing the PDF and the share picture needs font support.
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig libfreetype6 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --no-create-home jarlume
USER jarlume
COPY --from=build /app/target/jarlume-backend-*.jar app.jar
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Djava.awt.headless=true", "-jar", "app.jar"]
