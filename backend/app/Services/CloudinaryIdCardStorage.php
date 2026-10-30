<?php

namespace App\Services;

use Cloudinary\Asset\AssetType;
use Cloudinary\Asset\DeliveryType;
use Cloudinary\Cloudinary;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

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

    public function delete(string $publicId): void
    {
        $this->cloudinary()->adminApi()->deleteAssets($publicId, [
            'resource_type' => AssetType::IMAGE,
            'type' => DeliveryType::AUTHENTICATED,
            'invalidate' => true,
        ]);
    }

    private function cloudinary(): Cloudinary
    {
        return new Cloudinary(config('cloudinary.url'));
    }
}
