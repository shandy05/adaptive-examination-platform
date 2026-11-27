
package com.examplatform.dto.admin;

import com.examplatform.enums.Role;

public record AdminProfileResponse(
        Long id,
        String fullName,
        String email,
        Role role,
        boolean enabled) {
}
