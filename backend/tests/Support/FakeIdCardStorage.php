<?php

namespace Tests\Support;

use App\Services\IdCardStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class FakeIdCardStorage implements IdCardStorage
{
    /**
     * @var array<int, string>
     */
    public array $uploads = [];

    /**
     * @var array<int, string>
     */
    public array $deletions = [];

    /**
     * @var array<string, array{bytes: string, mime: string}>
     */
    public array $files = [];

    public bool $failUploads = false;

    public bool $failDeletes = false;

    public bool $failFetches = false;

    public function upload(UploadedFile $file): string
    {
        if ($this->failUploads) {
            throw new RuntimeException('Forced upload failure.');
        }

        $path = $file->getRealPath();
        $bytes = $path === false ? false : file_get_contents($path);

        if ($bytes === false) {
            throw new RuntimeException('Forced upload failure.');
        }

        $publicId = 'id-cards/fake-'.Str::lower(Str::random(24));
        $this->uploads[] = $publicId;
        $this->files[$publicId] = [
            'bytes' => $bytes,
            'mime' => (string) $file->getMimeType(),
        ];

        return $publicId;
    }

    public function fetch(string $publicId, ?string $mime = null): array
    {
        if ($this->failFetches) {
            throw new RuntimeException('Forced fetch failure.');
        }

        if (! isset($this->files[$publicId])) {
            throw new RuntimeException('ID card not found.');
        }

        return $this->files[$publicId];
    }

    public function put(string $publicId, string $bytes, string $mime): void
    {
        $this->files[$publicId] = [
            'bytes' => $bytes,
            'mime' => $mime,
        ];
    }

    public function delete(string $publicId): void
    {
        if ($this->failDeletes) {
            throw new RuntimeException('Forced delete failure.');
        }

        $this->deletions[] = $publicId;
        unset($this->files[$publicId]);
    }
}
