<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Semester;
use App\Models\Subject;
use Illuminate\Database\Seeder;
use MongoDB\BSON\ObjectId;

/**
 * DEVELOPMENT SAMPLE DATA ONLY.
 *
 * This seeder creates a few sample subjects for local development. It is not
 * called by DatabaseSeeder and must not be treated as real college data.
 */
class SampleSubjectsSeeder extends Seeder
{
    public function run(): void
    {
        $samples = [
            'BCA' => [
                ['code' => 'BCA101', 'name' => 'Programming Fundamentals', 'description' => 'Development sample subject.'],
                ['code' => 'BCA102', 'name' => 'Digital Electronics', 'description' => 'Development sample subject.'],
                ['code' => 'BCA103', 'name' => 'Mathematics I', 'description' => 'Development sample subject.'],
                ['code' => 'BCA104', 'name' => 'Communication Skills', 'description' => 'Development sample subject.'],
            ],
            'BCOM' => [
                ['code' => 'BCOM101', 'name' => 'Financial Accounting', 'description' => 'Development sample subject.'],
                ['code' => 'BCOM102', 'name' => 'Business Organization', 'description' => 'Development sample subject.'],
                ['code' => 'BCOM103', 'name' => 'Business Mathematics', 'description' => 'Development sample subject.'],
                ['code' => 'BCOM104', 'name' => 'Business Communication', 'description' => 'Development sample subject.'],
            ],
        ];

        foreach ($samples as $departmentCode => $subjects) {
            $department = Department::where('code', $departmentCode)->first();

            if ($department === null) {
                $this->command?->warn("Skipping {$departmentCode}: department not found.");

                continue;
            }

            $semester = Semester::where('department_id', new ObjectId((string) $department->id))
                ->where('number', 1)
                ->first();

            if ($semester === null) {
                $this->command?->warn("Skipping {$departmentCode}: semester 1 not found.");

                continue;
            }

            foreach ($subjects as $subject) {
                Subject::updateOrCreate(
                    [
                        'department_id' => new ObjectId((string) $department->id),
                        'semester_id' => new ObjectId((string) $semester->id),
                        'code' => $subject['code'],
                    ],
                    [
                        'name' => $subject['name'],
                        'description' => $subject['description'],
                        'is_active' => true,
                    ],
                );
            }
        }
    }
}
