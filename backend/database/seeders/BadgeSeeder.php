<?php

namespace Database\Seeders;

use App\Models\Badge;
use Illuminate\Database\Seeder;

class BadgeSeeder extends Seeder
{
    public function run(): void
    {
        foreach (config('points.badges') as $definition) {
            $badge = Badge::where('code', $definition['code'])->first();

            if ($badge === null) {
                $badge = new Badge;
            }

            $badge->forceFill([
                'code' => $definition['code'],
                'name' => $definition['name'],
                'description' => $definition['description'],
                'is_active' => true,
                'sort_order' => (int) $definition['sort_order'],
            ]);
            $badge->save();
        }
    }
}
