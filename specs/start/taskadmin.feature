Feature: Task administration
  As a user
  I want to create, view and delete tasks
  So that I can keep track of my work

  Background:
    Given I am on the task management application

  Scenario: Create a task with all fields
    When I create a task with the following data:
      | title            | start date | description                  | status      |
      | Write spec       | 2026-12-10 | Draft the Gherkin feature    | In Progress |
    Then the task "Write spec" is saved
    And the task has start date "2026-12-10"
    And the task has description "Draft the Gherkin feature"
    And the task has status "In Progress"

  Scenario: Create a task without a title
    When I create a task with an empty title
    Then the task is not saved
    And I see the error "Title is required"

  Scenario: View the list of tasks
    Given the following tasks exist:
      | title        | start date | description         | status      |
      | Write spec   | 2026-12-10 | Draft the feature   | In Progress |
      | Review spec  | 2026-12-11 | Review with team    | To Do       |
    When I open the task list
    Then I see the tasks "Write spec" and "Review spec"

  Scenario: View the details of a task
    Given a task exists with title "Write spec", start date "2026-12-10", description "Draft the feature" and status "In Progress"
    When I open the task "Write spec"
    Then I see the title "Write spec"
    And I see the start date "2026-12-10"
    And I see the description "Draft the feature"
    And I see the status "In Progress"

  Scenario: Delete a task
    Given a task exists with title "Write spec"
    When I delete the task "Write spec"
    Then the task "Write spec" no longer appears in the task list
