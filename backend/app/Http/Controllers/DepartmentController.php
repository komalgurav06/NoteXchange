<?php

namespace App\Http\Controllers;

use App\Models\Department;
use App\Models\Semester;
use Illuminate\Http\JsonResponse;
use MongoDB\BSON\ObjectId;

class DepartmentController extends Controller
{
    public function index(): JsonResponse
    {
        $departments = Department::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('code')
            ->get();

        $semesters = Semester::query()
            ->whereIn('department_id', $departments->map(fn (Department $department) => new ObjectId($department->id))->all())
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('number')
            ->get()
            ->groupBy(fn (Semester $semester) => (string) $semester->department_id);

        return response()->json([
            'departments' => $departments->map(fn (Department $department) => [
                'id' => $department->id,
                'code' => $department->code,
                'name' => $department->name,
                'semesters' => $semesters->get((string) $department->id, collect())
                    ->map(fn (Semester $semester) => [
                        'id' => $semester->id,
                        'number' => $semester->number,
                        'label' => $semester->label,
                    ])->values(),
            ])->values(),
        ]);
    }
}
