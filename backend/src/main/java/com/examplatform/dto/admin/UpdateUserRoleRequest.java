
package com.examplatform.dto.admin;

import com.examplatform.enums.Role;
import jakarta.validation.constraints.NotNull;

public record UpdateUserRoleRequest(

        @NotNull(message = "User role is required") Role role

) {
}
