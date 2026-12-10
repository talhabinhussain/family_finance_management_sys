-- Migration 009: predefined member avatars.
ALTER TABLE member
    ADD COLUMN avatar_key VARCHAR(20) NOT NULL DEFAULT 'man-1';

ALTER TABLE member
    ADD CONSTRAINT member_avatar_key_check CHECK (
        avatar_key IN (
            'boy-1', 'boy-2', 'man-1', 'man-2',
            'old-man-1', 'old-man-2', 'girl-1', 'girl-2',
            'woman-1', 'woman-2', 'old-woman-1', 'old-woman-2'
        )
    );
