from login import login
from create import create
from update import update
from delete import delete
from read import read
def main():
    flag = True

    global accesss_token 

    while(flag):
        option = int(input('''Enter an option for an operation :
        1. Login
        2. Create Employee
        3. Read Employee
        4. Update Employee
        5. Delete Employee
        6. Exit
        '''))

        match option:
            case 1:
                accesss_token =login()
                print("Login sucessful")

            case 2:
                create(access_token=accesss_token )

            case 3:
                read(access_token=accesss_token)
                

            case 4:
                employee_id = employee_projection(access_token=accesss_token)
                update(access_token=accesss_token, employee_id=employee_id)

            case 5:
                employee_id = employee_projection(access_token=accesss_token)
                delete(access_token=accesss_token, employee_id=employee_id)
            
            case _:
                flag = False
                print("Exited sucessfully")
        


def employee_projection(access_token):
    employees = read(access_token=access_token)

    print("\n Employees")
    for idx, employee in enumerate(employees):
        employee["index"] = idx +1
        print(f"\n{employee["index"]}:{employee['name']}\n")

    num = int(input("Enter the Choice here : "))
    employee_id = [employee["employee_id"] for employee in employees if num == employee["index"] ]
    return employee_id

if __name__ == "__main__":
    main()