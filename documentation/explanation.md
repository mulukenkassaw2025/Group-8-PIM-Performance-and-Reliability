## login
1. npm run test:login:cloud -- -e PROFILE=baseline
2. npm run test:login:cloud -- -e PROFILE=concurrent
3. npm run test:login:cloud -- -e PROFILE=invalid
4. npm run test:login:cloud -- -e PROFILE=recovery
5. npm run test:login:cloud -- -e PROFILE=endurance
6. npm run test:login:cloud -- -e PROFILE=stress
7. ...

## Add Employee

1. npm run test:add-employee:cloud -- -e PROFILE=baseline -e RUN_ID=A11
2. npm run test:add-employee:cloud -- -e PROFILE=concurrent -e RUN_ID=A12
3. npm run test:add-employee:cloud -- -e PROFILE=duplicate -e RUN_ID=A13
4. npm run test:add-employee:cloud -- -e PROFILE=integrity -e RUN_ID=A14
5. npm run test:add-employee:cloud -- -e PROFILE=endurance -e RUN_ID=A15
6. npm run test:add-employee:cloud -- -e PROFILE=stress -e RUN_ID=A16
7. npm run test:add-employee:cloud -- -e PROFILE=recovery -e RUN_ID=A17

## Employee List



