<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use MongoDB\BSON\ObjectId as BSONObjectId;
use MongoDB\Laravel\Eloquent\Model;

class NullableObjectId implements CastsAttributes
{
    public function get($model, string $key, $value, array $attributes)
    {
        if (! $value instanceof BSONObjectId) {
            return $value;
        }

        return (string) $value;
    }

    public function set($model, string $key, $value, array $attributes)
    {
        if ($value === null) {
            return null;
        }

        if ($value instanceof BSONObjectId) {
            return $value;
        }

        return new BSONObjectId($value);
    }
}
