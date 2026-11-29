INSERT INTO reports (
    report_id, image_url, annotated_image_url, latitude, longitude,
    gps_accuracy_m, address_label, verification_status, report_status, user_notes
) VALUES
    (
        '11111111-1111-1111-1111-111111111111',
        '/uploads/raw/road_001.jpg',
        '/uploads/annotated/road_001.jpg',
        12.941020, 77.565510, 6.5,
        'Bull Temple Road, near Main Gate',
        'confirmed', 'open', 'Deep pothole near left lane'
    ),
    (
        '22222222-2222-2222-2222-222222222222',
        '/uploads/raw/road_002.jpg',
        '/uploads/annotated/road_002.jpg',
        12.942850, 77.568120, 8.0,
        'DVG Road Junction',
        'confirmed', 'in_review', 'Long cracks stretching across junction'
    ),
    (
        '33333333-3333-3333-3333-333333333333',
        '/uploads/raw/road_003.jpg',
        '/uploads/annotated/road_003.jpg',
        12.938410, 77.569800, 5.2,
        'NR Colony Cross',
        'confirmed', 'open', 'Severe alligator cracking after rain'
    ),
    (
        '44444444-4444-4444-4444-444444444444',
        '/uploads/raw/road_004.jpg',
        '/uploads/annotated/road_004.jpg',
        12.945100, 77.563900, 10.4,
        'Gandhi Bazaar Main Road',
        'confirmed', 'resolved', 'Transverse crack patched last week'
    ),
    (
        '55555555-5555-5555-5555-555555555555',
        '/uploads/raw/road_005.jpg',
        '/uploads/annotated/road_005.jpg',
        12.941110, 77.565570, 7.1,
        'Bull Temple Road, near Main Gate',
        'pending', 'open', 'Second report of the same pothole'
    );

INSERT INTO detections (
    report_id, damage_code, confidence, bbox_x1, bbox_y1, bbox_x2, bbox_y2, user_confirmed
) VALUES
    ('11111111-1111-1111-1111-111111111111', 'D40', 0.91, 142.5, 298.0, 389.2, 461.8, TRUE),
    ('11111111-1111-1111-1111-111111111111', 'D20', 0.78, 395.0, 310.4, 590.1, 470.0, TRUE),
    ('22222222-2222-2222-2222-222222222222', 'D00', 0.86, 88.0, 120.5, 195.4, 512.0, TRUE),
    ('22222222-2222-2222-2222-222222222222', 'D10', 0.74, 210.0, 260.0, 540.0, 315.2, TRUE),
    ('33333333-3333-3333-3333-333333333333', 'D20', 0.89, 104.2, 220.0, 520.8, 495.5, TRUE),
    ('44444444-4444-4444-4444-444444444444', 'D10', 0.82, 65.0, 310.0, 580.0, 368.4, TRUE),
    ('55555555-5555-5555-5555-555555555555', 'D40', 0.88, 150.0, 290.0, 378.0, 455.0, TRUE);
