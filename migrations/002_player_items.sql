CREATE TABLE player_items (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	position INT NOT NULL,
	item VARCHAR(64) NOT NULL,
	slot VARCHAR(16) NULL,
	KEY ix_player_items_player ( player_id, position ),
	CONSTRAINT fk_player_items_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
