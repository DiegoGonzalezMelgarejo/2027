# Una sola imagen con las pantallas y la API: la API sirve las pantallas en la misma dirección.
# Ver "Publicar gratis" en el README.

FROM node:22-slim AS pantallas
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci
COPY frontend/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /backend
COPY backend/pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY backend/src ./src
COPY --from=pantallas /frontend/dist ./src/main/resources/static
RUN mvn -B -q -DskipTests package \
 && java -Djarmode=tools -jar target/catequesis-*.jar extract --destination /extraido \
 && mv /extraido/catequesis-*.jar /extraido/catequesis.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=api /extraido/ ./
# Arranque de práctica, sin base de datos, para guardar las clases ya preparadas (CDS).
# Con la poca CPU de un plan gratis, reduce mucho la espera cuando la aplicación despierta.
RUN JWT_SECRETO=solo-para-construir-la-imagen-no-se-usa-despues \
    java -XX:ArchiveClassesAtExit=catequesis.jsa -XX:+UseSerialGC -Dspring.context.exit=onRefresh \
      -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none \
      -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
      -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
      -jar catequesis.jar
RUN useradd --system catequesis
USER catequesis
# Ajustado para 512 MB de memoria
ENV JAVA_OPTS="-Xmx200m -Xss512k -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:ReservedCodeCacheSize=48m"
CMD ["sh", "-c", "exec java -XX:SharedArchiveFile=catequesis.jsa $JAVA_OPTS -jar catequesis.jar"]
