
package com.examplatform.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(

                @NotBlank(message = "Email is required") @Email(message = "Please provide a valid email address") @Size(max = 254, message = "Email cannot exceed 254 characters") String email,

                @NotBlank(message = "Password is required") String password) {
}
