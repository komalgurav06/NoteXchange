<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Semester;
use Illuminate\Database\Seeder;
use MongoDB\BSON\ObjectId;

class MasterDataSeeder extends Seeder
{
    public function run(): void
    {
        // Development sample data only. Replace before production use.
        $departments = [
            ['code' => 'BCA', 'name' => 'Bachelor of Computer Applications', 'sort_order' => 1],
            ['code' => 'BCOM', 'name' => 'Bachelor of Commerce', 'sort_order' => 2],
        ];

        foreach ($departments as $data) {
            $department = Department::updateOrCreate(
                ['code' => $data['code']],
                [
                    'name' => $data['name'],
                    'is_active' => true,
                    'sort_order' => $data['sort_order'],
                ],
            );

            foreach (range(1, 6) as $number) {
                Semester::updateOrCreate(
                    [
                        'department_id' => new ObjectId($department->id),
                        'number' => $number,
                    ],
                    [
                        'label' => 'Semester '.$number,
                        'is_active' => true,
                        'sort_order' => $number,
                    ],
                );
            }
        }
    }
}
