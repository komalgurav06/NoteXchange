<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use App\Services\IdCardStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use MongoDB\BSON\ObjectId;
use Throwable;

class RegistrationController extends Controller
{
    public function store(RegisterRequest $request, IdCardStorage $storage): JsonResponse
    {
        $validated = $request->validated();
        $file = $request->file('id_card');

        try {
            $publicId = $storage->upload($file);
        } catch (Throwable) {
            throw ValidationException::withMessages([
                'id_card' => ['The ID card could not be uploaded. Please try again.'],
            ]);
        }

        try {
            $user = new User;
            $user->fill([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'enrollment_number' => $validated['enrollment_number'],
                'department_id' => new ObjectId($validated['department_id']),
                'semester_id' => new ObjectId($validated['semester_id']),
                'id_card_public_id' => $publicId,
                'id_card_storage' => 'cloudinary',
                'id_card_mime' => (string) $file->getMimeType(),
                'id_card_size' => $file->getSize(),
                'id_card_hash' => hash_file('sha256', $file->getRealPath()),
                'id_card_uploaded_at' => now(),
            ]);
            $user->forceFill([
                'role' => 'student',
                'status' => 'pending',
            ]);
            $user->save();
        } catch (Throwable $exception) {
            try {
                $storage->delete($publicId);
            } catch (Throwable) {
            }

            throw $exception;
        }

        return response()->json([
            'message' => 'Registration submitted. Your account is pending approval.',
        ], 201);
    }
}
