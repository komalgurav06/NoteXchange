<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use MongoDB\Laravel\Auth\User as Authenticatable;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $connection = 'mongodb';

    protected $table = 'users';

    protected $fillable = [
        'name',
        'email',
        'password',
        'enrollment_number',
        'department_id',
        'semester_id',
        'id_card_public_id',
        'id_card_storage',
        'id_card_mime',
        'id_card_size',
        'id_card_hash',
        'id_card_uploaded_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $attributes = [
        'role' => 'student',
        'status' => 'pending',
        'points_total' => 0,
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'department_id' => ObjectId::class,
            'semester_id' => ObjectId::class,
            'id_card_size' => 'integer',
            'id_card_uploaded_at' => 'datetime',
            'points_total' => 'integer',
            'status_changed_at' => 'datetime',
            'approved_by' => ObjectId::class,
            'approved_at' => 'datetime',
            'rejected_by' => ObjectId::class,
            'rejected_at' => 'datetime',
            'suspended_by' => ObjectId::class,
            'suspended_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    protected function email(): Attribute
    {
        return Attribute::make(
            set: fn (string $value): string => strtolower($value),
        );
    }

    protected function enrollmentNumber(): Attribute
    {
        return Attribute::make(
            set: fn (?string $value): ?string => $value === null ? null : strtoupper($value),
        );
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function semester(): BelongsTo
    {
        return $this->belongsTo(Semester::class, 'semester_id');
    }
}
