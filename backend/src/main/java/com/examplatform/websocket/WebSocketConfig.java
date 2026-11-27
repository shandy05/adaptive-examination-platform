
package com.examplatform.websocket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

        private final WebSocketAuthInterceptor webSocketAuthInterceptor;

        private final WebSocketSessionValidationInterceptor webSocketSessionValidationInterceptor;

        private final WebSocketOutboundSecurityInterceptor webSocketOutboundSecurityInterceptor;

        @Value("${WS_ALLOWED_ORIGINS:http://localhost:5173}")
        private String allowedOrigins = "http://localhost:5173";

        public WebSocketConfig(
                        WebSocketAuthInterceptor webSocketAuthInterceptor,
                        WebSocketSessionValidationInterceptor webSocketSessionValidationInterceptor,
                        WebSocketOutboundSecurityInterceptor webSocketOutboundSecurityInterceptor) {
                this.webSocketAuthInterceptor = webSocketAuthInterceptor;

                this.webSocketSessionValidationInterceptor = webSocketSessionValidationInterceptor;

                this.webSocketOutboundSecurityInterceptor = webSocketOutboundSecurityInterceptor;
        }

        @Override
        public void configureMessageBroker(
                        MessageBrokerRegistry config) {
                config.enableSimpleBroker("/topic", "/queue");

                config.setApplicationDestinationPrefixes("/app");

                config.setUserDestinationPrefix("/user");
        }

        @Override
        public void registerStompEndpoints(
                        StompEndpointRegistry registry) {
                String[] originPatterns = Arrays.stream(
                                allowedOrigins.split(","))
                                .map(String::trim)
                                .filter(origin -> !origin.isBlank())
                                .toArray(String[]::new);

                registry.addEndpoint("/ws")
                                .setAllowedOriginPatterns(originPatterns);
        }

        @Override
        public void configureClientInboundChannel(
                        ChannelRegistration registration) {
                registration.interceptors(
                                webSocketAuthInterceptor,
                                webSocketSessionValidationInterceptor);
        }

        @Override
        public void configureClientOutboundChannel(
                        ChannelRegistration registration) {
                registration.interceptors(
                                webSocketOutboundSecurityInterceptor);
        }
}
