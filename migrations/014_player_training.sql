ALTER TABLE players ADD COLUMN lessons_paid INT NOT NULL DEFAULT 0, ADD COLUMN lessons_undone INT NOT NULL DEFAULT 0;
CREATE TABLE player_training (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	ability VARCHAR(40) NOT NULL,
	UNIQUE KEY ux_player_training ( player_id, ability ),
	CONSTRAINT fk_player_training_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
