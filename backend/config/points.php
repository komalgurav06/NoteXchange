<?php

return [
    'reasons' => [
        'note_upload' => 'note_upload',
        'rating' => 'rating',
        'request_fulfilled' => 'request_fulfilled',
        'reversal' => 'reversal',
    ],

    'note_upload' => [
        'points' => 10,
    ],

    'rating' => [
        'high_value_min' => 4,
        'high_points' => 2,
        'mid_value' => 3,
        'mid_points' => 1,
        'low_points' => 0,
        'cap_per_note' => 40,
    ],

    'request_fulfilled' => [
        'points' => 15,
    ],

    'badges' => [
        'exam_savior' => [
            'code' => 'exam_savior',
            'name' => 'Exam Savior',
            'description' => 'Fulfilled 3 note requests.',
            'how_to_earn' => 'Fulfill 3 note requests for other students.',
            'threshold' => 3,
            'sort_order' => 10,
        ],
        'consistent_contributor' => [
            'code' => 'consistent_contributor',
            'name' => 'Consistent Contributor',
            'description' => 'Published originals in 3 different calendar weeks.',
            'how_to_earn' => 'Publish original notes in 3 different calendar weeks.',
            'weeks' => 3,
            'sort_order' => 20,
        ],
        'subject_expert' => [
            'code' => 'subject_expert',
            'name' => 'Subject Expert',
            'description' => '3 published originals in one subject with at least 5 ratings and an average of 4.0 or more.',
            'how_to_earn' => 'Publish 3 originals in one subject, collect at least 5 ratings, and keep the average at 4.0 or higher.',
            'min_notes' => 3,
            'min_ratings' => 5,
            'min_average' => 4.0,
            'sort_order' => 30,
        ],
    ],

    'badge_notification' => [
        'type' => 'badge_awarded',
        'title' => 'New badge unlocked',
        'body' => 'You unlocked a new badge.',
    ],

    'leaderboard' => [
        'per_page' => 20,
        'max_pages' => 5,
        'period_days' => 30,
        'throttle_per_minute' => 60,
    ],

    'me' => [
        'history_limit' => 20,
    ],
];
