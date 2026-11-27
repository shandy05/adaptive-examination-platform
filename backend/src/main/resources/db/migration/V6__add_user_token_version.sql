
-- V6: Add token version for JWT session revocation.
--
-- Every user starts with token version 0.
-- Issued JWTs will contain the user's current version.
-- Changing a password will increment this version.
-- JWTs containing an older version will be rejected.

ALTER TABLE users
ADD COLUMN token_version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE users
ADD CONSTRAINT chk_users_token_version_nonnegative
CHECK (token_version >= 0);
