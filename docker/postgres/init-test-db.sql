-- Runs once, when the Postgres volume is first created.
-- The integration tests use their own database so they never wipe your dev data.
CREATE DATABASE tickets_test;
