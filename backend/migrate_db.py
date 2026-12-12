
from sqlalchemy import inspect, text
from app.core.database import engine


def migrate_database():
    inspector = inspect(engine)

    # Migration 1: Add supported_parameters to machine_types
    machine_type_columns = [
        column["name"]
        for column in inspector.get_columns("machine_types")
    ]

    if "supported_parameters" not in machine_type_columns:
        with engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE machine_types "
                "ADD COLUMN supported_parameters JSON NOT NULL DEFAULT '[]'"
            ))
        print("Added supported_parameters column.")
    else:
        print("supported_parameters already exists.")

    # Migration 2: Add status to machines
    machine_columns = [
        column["name"]
        for column in inspector.get_columns("machines")
    ]

    if "status" not in machine_columns:
        with engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE machines "
                "ADD COLUMN status VARCHAR(50) NOT NULL DEFAULT 'inactive'"
            ))
        print("Added status column.")
    else:
        print("status already exists.")

    print("Database migration completed successfully.")


if __name__ == "__main__":
    migrate_database()


    # Migration 3: Create sensor_readings table
    from app.models.reading import SensorReading

    inspector = inspect(engine)

    if "sensor_readings" not in inspector.get_table_names():
        SensorReading.__table__.create(bind=engine)
        print("Created sensor_readings table.")
    else:
        print("sensor_readings table already exists.")


    # Migration 4: Create predictions table
    from app.models.prediction import Prediction

    inspector = inspect(engine)

    if "predictions" not in inspector.get_table_names():
        Prediction.__table__.create(bind=engine)
        print("Created predictions table.")
    else:
        print("predictions table already exists.")

            # Migration 5: Create alerts table
    from app.models.alert import Alert

    inspector = inspect(engine)

    if "alerts" not in inspector.get_table_names():
        Alert.__table__.create(bind=engine)
        print("Created alerts table.")
    else:
        print("alerts table already exists.")