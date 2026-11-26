
# Stage 1: Build the Spring Boot application
FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /workspace

COPY pom.xml ./
COPY src ./src

RUN mvn -B -ntp -DskipTests package


# Stage 2: Run the application
FROM eclipse-temurin:21-jre-noble

# Install curl for container health checks
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Use a non-root application account
RUN groupadd --system examsphere \
    && useradd --system \
       --gid examsphere \
       --home-dir /app \
       --shell /usr/sbin/nologin \
       examsphere

WORKDIR /app

COPY --from=build \
    --chown=examsphere:examsphere \
    /workspace/target/*.jar \
    app.jar

USER examsphere

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
