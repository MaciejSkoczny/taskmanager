Feature: Task administration
  As a user
  I want to create, view, update and delete tasks
  So that I can keep track of my work

  Background:
    Given I am on the task management application

  Scenario: Create a task with all fields
    When I create a task with the following data:
      | title            | start date | due date   | description                  | status      |
      | Write spec       | 2026-12-10 | 2026-12-15 | Draft the Gherkin feature    | In Progress |
    Then the task "Write spec" is saved
    And the task has start date "2026-12-10"
    And the task has due date "2026-12-15"
    And the task has description "Draft the Gherkin feature"
    And the task has status "In Progress"

  Scenario: Create a task without a title
    When I create a task with an empty title
    Then the task is not saved
    And I see the error "Title is required"

  Scenario: Create a task without a due date
    When I create a task with the following data:
      | title      | start date | due date | description | status |
      | Write spec | 2026-12-10 |          |             | To Do  |
    Then the task "Write spec" is saved
    And the task has no due date

  Scenario: Create a task with a due date before the start date
    When I create a task with the following data:
      | title      | start date | due date   | description | status |
      | Write spec | 2026-12-10 | 2026-12-09 |             | To Do  |
    Then the task is not saved
    And I see the due date error "Due date must not be before the start date"

  Scenario: View the list of tasks
    Given the following tasks exist:
      | title        | start date | description         | status      |
      | Write spec   | 2026-12-10 | Draft the feature   | In Progress |
      | Review spec  | 2026-12-11 | Review with team    | To Do       |
    When I open the task list
    Then I see the tasks "Write spec" and "Review spec"

  Scenario: View the details of a task
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "Draft the feature" and status "In Progress"
    When I open the task "Write spec"
    Then I see the title "Write spec"
    And I see the start date "2026-12-10"
    And I see the due date "2026-12-15"
    And I see the description "Draft the feature"
    And I see the status "In Progress"

  Scenario: Update a task
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "Draft the feature" and status "To Do"
    When I edit the task "Write spec" and change it to:
      | title             | start date | due date   | description         | status      |
      | Write final spec  | 2026-12-12 | 2026-12-20 | Finalize the spec   | In Progress |
    Then the task "Write final spec" is saved
    And the task has start date "2026-12-12"
    And the task has due date "2026-12-20"
    And the task has description "Finalize the spec"
    And the task has status "In Progress"
    And the task "Write spec" no longer appears in the task list

  Scenario: Update a task with an empty title
    Given a task exists with title "Write spec"
    When I edit the task "Write spec" and clear the title
    Then the changes are not saved
    And I see the error "Title is required"
    And the task "Write spec" keeps its original data

  Scenario: Cancel updating a task
    Given a task exists with title "Write spec"
    When I edit the task "Write spec", change the title to "Other" and cancel
    Then the task "Write spec" keeps its original data

  Scenario: Delete a task
    Given a task exists with title "Write spec"
    When I delete the task "Write spec"
    Then the task "Write spec" no longer appears in the task list
