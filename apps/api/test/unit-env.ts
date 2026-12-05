process.env.DATABASE_URL ??= 'postgresql://edu:edu@localhost:5440/edu_test';
process.env.JWT_ACCESS_SECRET ??= 'unit-test-access-secret-0123456789';
process.env.JWT_REFRESH_SECRET ??= 'unit-test-refresh-secret-0123456789';
process.env.NODE_ENV = 'test';
