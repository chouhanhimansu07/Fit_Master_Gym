<?php
return [
    'dsn' => getenv('FITMASTER_DSN') ?: 'mysql:host=127.0.0.1;dbname=fit_master;charset=utf8mb4',
    'user' => getenv('FITMASTER_DB_USER') ?: 'root',
    'password' => getenv('FITMASTER_DB_PASSWORD') ?: '',
];
