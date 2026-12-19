Feature: Task administration
  As a user
  I want to create, view, update and delete tasks
  So that I can keep track of my work

  Background:
    Given I am on the task management application

  Scenario: Open the task form in a pop up
    When I click New task
    Then I see the task pop up titled "Create task"

  Scenario: Cancel the new task pop up
    When I click New task
    And I cancel the task pop up
    Then the task pop up is closed
    And the task is not saved

  Scenario: New task dates default to today
    Given today is "2026-12-18"
    When I click New task
    Then the start date field shows "2026-12-18"
    And the due date field shows "2026-12-18"

  Scenario: Create a task with a chosen start date
    Given today is "2026-12-10"
    When I create a task with the following data:
      | title      | start date | due date   | description | status | story points |
      | Write spec | 2026-12-14 | 2026-12-16 |             | To Do  | 3            |
    Then the task "Write spec" is saved
    And the task has start date "2026-12-14"
    And the task has due date "2026-12-16"

  Scenario: The due date follows a later start date
    Given today is "2026-12-10"
    When I click New task
    And I set the start date to "2026-12-14"
    Then the due date field shows "2026-12-14"

  Scenario: Create a task with an empty start date
    When I create a task with an empty start date
    Then the task is not saved
    And I see the start date error "Start date is required"
    And the task pop up stays open

  Scenario: Create a task with all fields
    Given today is "2026-12-10"
    When I create a task with the following data:
      | title            | due date   | description                  | status      | story points |
      | Write spec       | 2026-12-15 | Draft the Gherkin feature    | In Progress | 5            |
    Then the task "Write spec" is saved
    And the task has start date "2026-12-10"
    And the task has due date "2026-12-15"
    And the task has description "Draft the Gherkin feature"
    And the task has status "In Progress"
    And the task has story points "5"
    And the task pop up is closed

  Scenario: Create a task without a title
    When I create a task with an empty title
    Then the task is not saved
    And I see the error "Title is required"
    And the task pop up stays open

  Scenario: Create a task without story points
    When I create a task with no story points
    Then the task is not saved
    And I see the warning "Story points are required"

  Scenario: Create a task without a due date
    When I create a task with the following data:
      | title      | due date | description | status | story points |
      | Write spec |          |             | To Do  | 3            |
    Then the task "Write spec" is saved
    And the task has no due date

  Scenario: Create a task with a due date before the start date
    Given today is "2026-12-10"
    When I create a task with the following data:
      | title      | due date   | description | status | story points |
      | Write spec | 2026-12-09 |             | To Do  | 3            |
    Then the task is not saved
    And I see the due date error "Due date must not be before the start date"

  Scenario: View the list of tasks
    Given the following tasks exist:
      | title        | start date | description         | status      | story points |
      | Write spec   | 2026-12-10 | Draft the feature   | In Progress | 5            |
      | Review spec  | 2026-12-11 | Review with team    | To Do       | 13           |
    When I open the task list
    Then I see the tasks "Write spec" and "Review spec"
    And the task "Write spec" shows story points "5" in the list
    And the task "Review spec" shows story points "13" in the list

  Scenario: View the details of a task
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "Draft the feature", status "In Progress" and story points "8"
    When I open the task "Write spec"
    Then I see the title "Write spec"
    And I see the start date "2026-12-10"
    And I see the due date "2026-12-15"
    And I see the description "Draft the feature"
    And I see the status "In Progress"
    And I see the story points "8"

  Scenario: Edit a task in a pop up
    Given a task exists with title "Write spec"
    When I click edit on the task "Write spec"
    Then I see the task pop up titled "Edit task"
    And the title field shows "Write spec"

  Scenario: Update a task
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "Draft the feature", status "To Do" and story points "3"
    When I edit the task "Write spec" and change it to:
      | title             | due date   | description         | status      | story points |
      | Write final spec  | 2026-12-20 | Finalize the spec   | In Progress | 13           |
    Then the task "Write final spec" is saved
    And the task has start date "2026-12-10"
    And the task has due date "2026-12-20"
    And the task has description "Finalize the spec"
    And the task has status "In Progress"
    And the task has story points "13"
    And the task "Write final spec" shows story points "13" in the list
    And the task "Write spec" no longer appears in the task list
    And the task pop up is closed

  Scenario: Change the start date of a task
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "", status "To Do" and story points "3"
    When I edit the task "Write spec" and change it to:
      | title      | start date | status | story points |
      | Write spec | 2026-12-12 | To Do  | 3            |
    Then the task has start date "2026-12-12"
    And the task has due date "2026-12-15"

  Scenario: Update a task with an empty title
    Given a task exists with title "Write spec"
    When I edit the task "Write spec" and clear the title
    Then the changes are not saved
    And I see the error "Title is required"
    And the task pop up stays open
    And the task "Write spec" keeps its original data

  Scenario: Cancel updating a task
    Given a task exists with title "Write spec"
    When I edit the task "Write spec", change the title to "Other" and cancel
    Then the task "Write spec" keeps its original data
    And the task pop up is closed

  Scenario: Confirm before deleting a task
    Given a task exists with title "Write spec"
    When I click delete on the task "Write spec"
    Then I see the delete confirmation for the task "Write spec"
    And the task "Write spec" still appears in the task list

  Scenario: Delete a task
    Given a task exists with title "Write spec"
    When I delete the task "Write spec" and confirm
    Then the task "Write spec" no longer appears in the task list

  Scenario: Cancel deleting a task
    Given a task exists with title "Write spec"
    When I delete the task "Write spec" and cancel
    Then the task "Write spec" still appears in the task list
