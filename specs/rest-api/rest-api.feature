Feature: Task REST API and database
  As a user
  I want my tasks stored in a PostgreSQL database behind a REST API described with OpenAPI
  So that the web site and other programs share the same tasks, all served by one web server

  Background:
    Given the task API is running with no tasks

  Scenario: The same server serves the web site
    When I request the page "/"
    Then the response status is 200
    And the response is an HTML page

  Scenario: The API describes itself with OpenAPI
    When I request the path "/api/openapi.yaml"
    Then the response status is 200
    And the OpenAPI document lists these operations:
      | method | path             |
      | get    | /api/tasks       |
      | post   | /api/tasks       |
      | get    | /api/tasks/{id}  |
      | put    | /api/tasks/{id}  |
      | delete | /api/tasks/{id}  |
      | post   | /api/tasks/{id}/move |

  Scenario: Create a task
    When I send POST /api/tasks with the following task:
      | title      | startDate  | dueDate    | description | status | storyPoints |
      | Write spec | 2026-12-14 | 2026-12-16 | First draft | To Do  | 3           |
    Then the response status is 201
    And the response task has an id
    And the response task has these values:
      | title      | startDate  | dueDate    | description | status | storyPoints |
      | Write spec | 2026-12-14 | 2026-12-16 | First draft | To Do  | 3           |

  Scenario: Create a task without a due date
    When I send POST /api/tasks with the following task:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  | 3           |
    Then the response status is 201
    And the response task has due date ""

  Scenario: Create a task without a title
    When I send POST /api/tasks with the following task:
      | title | startDate  | dueDate | description | status | storyPoints |
      |       | 2026-12-14 |         |             | To Do  | 3           |
    Then the response status is 400
    And the response error for "title" is "Title is required"
    And there are 0 tasks

  Scenario: Create a task without story points
    When I send POST /api/tasks with the following task:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  |             |
    Then the response status is 400
    And the response error for "storyPoints" is "Story points are required"
    And there are 0 tasks

  Scenario: Create a task with a due date before the start date
    When I send POST /api/tasks with the following task:
      | title      | startDate  | dueDate    | description | status | storyPoints |
      | Write spec | 2026-12-14 | 2026-12-10 |             | To Do  | 3           |
    Then the response status is 400
    And the response error for "dueDate" is "Due date must not be before the start date"
    And there are 0 tasks

  Scenario: List the tasks sorted by start date
    Given these tasks exist:
      | title  | startDate  | dueDate | description | status      | storyPoints |
      | Second | 2026-12-20 |         |             | To Do       | 2           |
      | First  | 2026-12-10 |         |             | In Progress | 5           |
    When I send GET /api/tasks
    Then the response status is 200
    And the response lists these titles in order: "First, Second"

  Scenario: List when there are no tasks
    When I send GET /api/tasks
    Then the response status is 200
    And the response lists these titles in order: ""

  Scenario: Get one task
    Given these tasks exist:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         | Notes       | To Do  | 8           |
    When I send GET for the task "Write spec"
    Then the response status is 200
    And the response task has these values:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         | Notes       | To Do  | 8           |

  Scenario: Get a task that does not exist
    When I send GET /api/tasks/00000000-0000-0000-0000-000000000000
    Then the response status is 404

  Scenario: Get a task with an id that is not valid
    When I send GET /api/tasks/not-an-id
    Then the response status is 404

  Scenario: Update a task
    Given these tasks exist:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  | 3           |
    When I send PUT for the task "Write spec" with the following task:
      | title       | startDate  | dueDate    | description | status      | storyPoints |
      | Write specs | 2026-12-15 | 2026-12-18 | Revised     | In Progress | 5           |
    Then the response status is 200
    And the response task has these values:
      | title       | startDate  | dueDate    | description | status      | storyPoints |
      | Write specs | 2026-12-15 | 2026-12-18 | Revised     | In Progress | 5           |
    And there is 1 task

  Scenario: Update a task with an empty title
    Given these tasks exist:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  | 3           |
    When I send PUT for the task "Write spec" with the following task:
      | title | startDate  | dueDate | description | status | storyPoints |
      |       | 2026-12-14 |         |             | To Do  | 3           |
    Then the response status is 400
    And the response error for "title" is "Title is required"
    And the task "Write spec" is unchanged

  Scenario: Update a task that does not exist
    When I send PUT /api/tasks/00000000-0000-0000-0000-000000000000 with the following task:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  | 3           |
    Then the response status is 404

  Scenario: Delete a task
    Given these tasks exist:
      | title      | startDate  | dueDate | description | status | storyPoints |
      | Write spec | 2026-12-14 |         |             | To Do  | 3           |
    When I send DELETE for the task "Write spec"
    Then the response status is 204
    And there are 0 tasks

  Scenario: Delete a task that does not exist
    When I send DELETE /api/tasks/00000000-0000-0000-0000-000000000000
    Then the response status is 404

  Scenario: The API answers malformed JSON with a client error
    When I send POST /api/tasks with the body "{not json"
    Then the response status is 400

  Scenario: Move a task to another status and position
    Given these tasks exist:
      | title | startDate  | dueDate | description | status | storyPoints |
      | One   | 2026-12-10 |         |             | To Do  | 3           |
      | Two   | 2026-12-11 |         |             | To Do  | 3           |
      | Three | 2026-12-12 |         |             | Done   | 3           |
    When I send POST move for the task "One" with status "Done" and index 0
    Then the response status is 200
    And the response task has status "Done"
    And the status "Done" lists the tasks in order: "One, Three"

  Scenario: Move a task to a status that is not valid
    Given these tasks exist:
      | title | startDate  | dueDate | description | status | storyPoints |
      | One   | 2026-12-10 |         |             | To Do  | 3           |
    When I send POST move for the task "One" with status "Blocked" and index 0
    Then the response status is 400

  Scenario: The web application keeps its tasks in the database
    Given I am on the task management application
    When I create a task with the following data:
      | title      | start date | due date   | description | status | story points |
      | Write spec | 2026-12-14 | 2026-12-16 |             | To Do  | 3           |
    And I reload the page
    Then the task list shows "Write spec"
    And the API has a task titled "Write spec"

  Scenario: The web application shows an error when the server cannot be reached
    Given I am on the task management application
    And the server does not answer API requests
    When I create a task with the following data:
      | title      | start date | due date   | description | status | story points |
      | Write spec | 2026-12-14 | 2026-12-16 |             | To Do  | 3           |
    Then I see the server error "Could not reach the server"
    And the task pop up stays open
