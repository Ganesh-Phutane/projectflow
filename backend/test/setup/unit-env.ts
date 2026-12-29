// Unit tests must not depend on a developer's .env or a database.
process.env.NODE_ENV = 'test';
process.env.ENV_FILE = '__no_env_file__';
process.env.DATABASE_URL ??= 'postgresql://unit:unit@localhost:5432/unit';
process.env.JWT_SECRET ??= 'unit-test-secret-unit-test-secret-0123456789';
process.env.SCRYPT_COST = '1024';
