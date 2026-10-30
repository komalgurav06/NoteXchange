<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $database = DB::connection('mongodb')->getDatabaseName();

        if ($database !== 'notexchange_test') {
            throw new RuntimeException("Unsafe test database: [{$database}].");
        }
    }
}
