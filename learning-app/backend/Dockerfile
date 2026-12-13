# Produkcja (RPi 5 arm64 i VPS amd64 - obrazy bazowe maja obie architektury; budowane na miejscu).
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
# Zaleznosci osobna warstwa - zmiana kodu nie pobiera ich od nowa
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Limit pamieci wzgledem RAM (RPi) - nadpisywany zmienna JAVA_OPTS w infra/.env
ENV JAVA_OPTS="-XX:MaxRAMPercentage=40"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
