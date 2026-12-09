from pathlib import Path
from openpyxl import Workbook, load_workbook

CREDENTIALS_FILE = Path("secure_data/employee_credentials.xlsx")

HEADERS = ["Email", "Temporary Password"]


def append_employee_credentials(credentials: list[dict]):
    if not credentials:
        return

    CREDENTIALS_FILE.parent.mkdir(parents=True, exist_ok=True)

    if CREDENTIALS_FILE.exists():
        workbook = load_workbook(CREDENTIALS_FILE)
        worksheet = workbook.active
    else:
        workbook = Workbook()
        worksheet = workbook.active
        worksheet.title = "Employee Credentials"
        worksheet.append(HEADERS)

    for credential in credentials:
        worksheet.append([
            credential["email"],
            credential["temporary_password"],
        ])

    workbook.save(CREDENTIALS_FILE)
    workbook.close()