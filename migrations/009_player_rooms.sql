CREATE TABLE player_rooms (
	player_id BIGINT NOT NULL,
	room_id VARCHAR(64) NOT NULL,
	PRIMARY KEY ( player_id, room_id ),
	CONSTRAINT fk_player_rooms_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
