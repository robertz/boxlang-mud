CREATE TABLE player_affects (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	position INT NOT NULL,
	name VARCHAR(32) NOT NULL,
	seconds_left INT NOT NULL,
	KEY ix_player_affects_player ( player_id, position ),
	CONSTRAINT fk_player_affects_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
