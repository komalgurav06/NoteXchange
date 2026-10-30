<?php

namespace App\Services;

use Cloudinary\Asset\AssetType;
use Cloudinary\Asset\DeliveryType;
use Cloudinary\Cloudinary;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class CloudinaryIdCardStorage implements IdCardStorage
{
    public function upload(UploadedFile $file): string
    {
        $path = $file->getRealPath();

        if ($path === false) {
            throw new RuntimeException('The uploaded ID card is not readable.');
        }

        $result = $this->cloudinary()->uploadApi()->upload($path, [
            'resource_type' => AssetType::IMAGE,
            'type' => DeliveryType::AUTHENTICATED,
            'folder' => config('cloudinary.id_card_folder'),
            'public_id' => Str::random(40),
            'overwrite' => false,
            'unique_filename' => false,
            'use_filename' => false,
            'discard_original_filename' => true,
        ]);

        return (string) $result['public_id'];
    }

    public function fetch(string $publicId, ?string $mime = null): array
    {
        try {
            $url = $this->cloudinary()->uploadApi()->privateDownloadUrl(
                $publicId,
                $this->formatForMime($mime),
                [
                    'type' => DeliveryType::AUTHENTICATED,
                    'expires_at' => time() + 60,
                ],
            );

            $response = Http::timeout(20)->get($url);
        } catch (Throwable $exception) {
            throw new RuntimeException('The ID card could not be fetched.', 0, $exception);
        }

        if (! $response->successful() || $response->body() === '') {
            throw new RuntimeException('The ID card could not be fetched.');
        }

        $contentType = trim(explode(';', (string) $response->header('Content-Type'))[0]);

        return [
            'bytes' => $response->body(),
            'mime' => $contentType !== '' ? $contentType : ($mime ?: 'application/octet-stream'),
        ];
    }

    public function delete(string $publicId): void
    {
        $this->cloudinary()->adminApi()->deleteAssets($publicId, [
            'resource_type' => AssetType::IMAGE,
            'type' => DeliveryType::AUTHENTICATED,
            'invalidate' => true,
        ]);
    }

    private function formatForMime(?string $mime): string
    {
        return match (strtolower((string) $mime)) {
            'image/jpeg', 'image/jpg' => 'jpg',
            'image/png' => 'png',
            'image/gif' => 'gif',
            'image/webp' => 'webp',
            'image/bmp' => 'bmp',
            'image/tiff' => 'tiff',
            'image/heic' => 'heic',
            'image/heif' => 'heif',
            default => 'png',
        };
    }

    private function cloudinary(): Cloudinary
    {
        return new Cloudinary(config('cloudinary.url'));
    }
}
