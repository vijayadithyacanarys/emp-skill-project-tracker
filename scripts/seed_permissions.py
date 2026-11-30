from app.database import SessionLocal
from app.services.permission_seed_service import seed_permission_catalogue


def main():
    with SessionLocal() as db:
        with db.begin():
            created_permissions, created_assignments = (
                seed_permission_catalogue(db)
            )

        print("Permission seeding completed successfully.")
        print(f"New permissions created: {created_permissions}")
        print(f"New role assignments created: {created_assignments}")


if __name__ == "__main__":
    main()