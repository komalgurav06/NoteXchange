<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Semester;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Tests\TestCase;

class DepartmentTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->cleanupTestData();
    }

    protected function tearDown(): void
    {
        $this->cleanupTestData();

        parent::tearDown();
    }

    public function test_departments_endpoint_lists_only_active_departments_and_semesters(): void
    {
        $second = $this->createDepartment(20);
        $first = $this->createDepartment(10);
        $this->createDepartment(5, false);

        $firstInactiveSemester = $this->createSemester($first, 3, false);
        $firstSecondSemester = $this->createSemester($first, 2);
        $firstFirstSemester = $this->createSemester($first, 1);
        $secondSemester = $this->createSemester($second, 1);

        $response = $this->getJson('/api/departments')->assertOk();

        $departments = $response->json('departments');

        $this->assertCount(2, $departments);
        $this->assertSame($first->code, $departments[0]['code']);
        $this->assertSame($second->code, $departments[1]['code']);
        $this->assertSame(
            [$firstFirstSemester->id, $firstSecondSemester->id],
            array_column($departments[0]['semesters'], 'id'),
        );
        $this->assertSame([$secondSemester->id], array_column($departments[1]['semesters'], 'id'));
        $this->assertNotContains($firstInactiveSemester->id, array_column($departments[0]['semesters'], 'id'));
    }

    private function createDepartment(int $sortOrder, bool $active = true): Department
    {
        return Department::create([
            'code' => 'DEPTTEST-'.Str::upper(Str::random(8)),
            'name' => 'Department Test',
            'is_active' => $active,
            'sort_order' => $sortOrder,
        ]);
    }

    private function createSemester(Department $department, int $number, bool $active = true): Semester
    {
        return Semester::create([
            'department_id' => new ObjectId($department->id),
            'number' => $number,
            'label' => 'Department Test Semester '.$number,
            'is_active' => $active,
            'sort_order' => $number,
        ]);
    }

    private function cleanupTestData(): void
    {
        Semester::where('label', 'like', 'Department Test%')->delete();
        Department::where('code', 'like', 'DEPTTEST%')->delete();
    }
}
