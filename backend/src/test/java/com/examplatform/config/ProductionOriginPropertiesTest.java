
package com.examplatform.config;

import org.junit.jupiter.api.Test;

import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.core.env.PropertiesPropertySource;
import org.springframework.core.env.PropertySourcesPropertyResolver;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Map;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;

class ProductionOriginPropertiesTest {

    private static final String REST_PROPERTY = "app.cors.allowed-origin";

    private static final String WEBSOCKET_PROPERTY = "app.websocket.allowed-origins";

    private PropertySourcesPropertyResolver createResolver(
            Map<String, Object> environment) {

        Properties properties = new Properties();

        try (InputStream input = getClass().getClassLoader()
                .getResourceAsStream(
                        "application-prod.properties")) {

            assertNotNull(
                    input,
                    "Production properties file must exist");

            properties.load(input);

        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }

        MutablePropertySources sources = new MutablePropertySources();

        sources.addFirst(
                new MapPropertySource(
                        "test-environment",
                        environment));

        sources.addLast(
                new PropertiesPropertySource(
                        "production-properties",
                        properties));

        return new PropertySourcesPropertyResolver(
                sources);
    }

    @Test
    void missingBothOriginsMustFailResolution() {

        PropertySourcesPropertyResolver resolver = createResolver(Map.of());

        assertThrows(
                IllegalArgumentException.class,
                () -> resolver.getRequiredProperty(
                        REST_PROPERTY));

        assertThrows(
                IllegalArgumentException.class,
                () -> resolver.getRequiredProperty(
                        WEBSOCKET_PROPERTY));
    }

    @Test
    void missingRestOriginMustFailResolution() {

        PropertySourcesPropertyResolver resolver = createResolver(Map.of(
                "WS_ALLOWED_ORIGINS",
                "https://app.example.com"));

        assertThrows(
                IllegalArgumentException.class,
                () -> resolver.getRequiredProperty(
                        REST_PROPERTY));

        assertEquals(
                "https://app.example.com",
                resolver.getRequiredProperty(
                        WEBSOCKET_PROPERTY));
    }

    @Test
    void missingWebSocketOriginsMustFailResolution() {

        PropertySourcesPropertyResolver resolver = createResolver(Map.of(
                "APP_CORS_ALLOWED_ORIGIN",
                "https://app.example.com"));

        assertEquals(
                "https://app.example.com",
                resolver.getRequiredProperty(
                        REST_PROPERTY));

        assertThrows(
                IllegalArgumentException.class,
                () -> resolver.getRequiredProperty(
                        WEBSOCKET_PROPERTY));
    }

    @Test
    void explicitProductionOriginsResolveCorrectly() {

        PropertySourcesPropertyResolver resolver = createResolver(Map.of(
                "APP_CORS_ALLOWED_ORIGIN",
                "https://app.example.com",
                "WS_ALLOWED_ORIGINS",
                "https://app.example.com"));

        assertEquals(
                "https://app.example.com",
                resolver.getRequiredProperty(
                        REST_PROPERTY));

        assertEquals(
                "https://app.example.com",
                resolver.getRequiredProperty(
                        WEBSOCKET_PROPERTY));
    }
}
