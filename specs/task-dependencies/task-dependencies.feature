Feature: Task dependencies
  As a user
  I want to say that a task depends on another task
  So that it is not planned or started before the other task is complete

  Background:
    Given I am on the task management application

  Scenario: The dependency drop down is below the story points
    Given a task exists with title "Design"
    When I click New task
    Then the Depends on field is below the Story points field
    And the Depends on field offers "None" and "Design"
    And the Depends on field shows "None"

  Scenario: A task cannot depend on itself or on a task that depends on it
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
      | Test   | 2026-12-16 | 2026-12-17 | Build      |
      | Docs   | 2026-12-10 | 2026-12-11 |            |
    When I click edit on the task "Design"
    Then the Depends on field offers "None" and "Docs"

  Scenario: Choosing a dependency moves the dates forward
    Given today is "2026-12-10"
    And the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-10 | 2026-12-15 |
    When I click New task
    And I set the due date to "2026-12-12"
    And I choose the dependency "Design"
    Then the start date field shows "2026-12-16"
    And the due date field shows "2026-12-18"
    And I see the hint "Earliest start 2026-12-16, after Design"

  Scenario: A start date that is already late enough is kept
    Given today is "2026-12-20"
    And the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-10 | 2026-12-15 |
    When I click New task
    And I choose the dependency "Design"
    Then the start date field shows "2026-12-20"

  Scenario: A start date set too early is moved to the earliest start
    Given today is "2026-12-10"
    And the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-10 | 2026-12-15 |
    When I click New task
    And I choose the dependency "Design"
    And I set the start date to "2026-12-11"
    And I leave the start date field
    Then the start date field shows "2026-12-16"

  Scenario: A dependency without a due date ends on its start date
    Given today is "2026-12-10"
    And the following tasks exist:
      | title  | start date | due date |
      | Design | 2026-12-14 |          |
    When I click New task
    And I choose the dependency "Design"
    Then the start date field shows "2026-12-15"

  Scenario: Save a task with a dependency
    Given today is "2026-12-10"
    And the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-10 | 2026-12-15 |
    When I create the task "Build" that depends on "Design"
    Then the task "Build" is saved
    And the task has start date "2026-12-16"
    When I open the task "Build"
    Then the details show that it depends on "Design"

  Scenario: Delaying a task moves the tasks that depend on it
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
      | Test   | 2026-12-16 | 2026-12-17 | Build      |
    When I change the due date of the task "Design" to "2026-12-14"
    Then the task "Build" runs from "2026-12-15" to "2026-12-18"
    And the task "Test" runs from "2026-12-19" to "2026-12-20"

  Scenario: Finishing a task earlier does not pull dependent tasks back
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-15 |            |
      | Build  | 2026-12-16 | 2026-12-18 | Design     |
    When I change the due date of the task "Design" to "2026-12-11"
    Then the task "Build" runs from "2026-12-16" to "2026-12-18"

  Scenario: A task cannot be started before its dependency is done
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
    When I change the status of the task "Build" to "In Progress"
    Then the changes are not saved
    And I see the status error "Cannot start before Design is done"
    And the task pop up stays open

  Scenario: A blocked card cannot be moved out of Pending
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
    When I switch to the Board view
    And I drag the card Build to the column In Progress
    Then the column "Pending" contains only the tasks "Design, Build"
    And I see the message "Cannot start before Design is done"

  Scenario: A task can be started once its dependency is done
    Given the following tasks exist:
      | title  | start date | due date   | status | depends on |
      | Design | 2026-12-10 | 2026-12-11 | Done   |            |
      | Build  | 2026-12-12 | 2026-12-15 | To Do  | Design     |
    When I change the status of the task "Build" to "In Progress"
    Then the task "Build" is saved
    And the task has status "In Progress"

  Scenario: Deleting a dependency frees the dependent task
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
    When I delete the task "Design" and confirm
    And I open the task "Build"
    Then the details show that it has no dependency
    And the task "Build" runs from "2026-12-12" to "2026-12-15"

  Scenario: The API moves a task that starts too early
    Given a task "Design" created through the API from "2026-12-10" to "2026-12-15"
    When I create through the API a task from "2026-12-11" to "2026-12-12" that depends on "Design"
    Then the response status is 201
    And the returned task runs from "2026-12-16" to "2026-12-17"

  Scenario: The API rejects a circular dependency
    Given a task "Design" created through the API from "2026-12-10" to "2026-12-11"
    And a task "Build" created through the API that depends on "Design"
    When I make "Design" depend on "Build" through the API
    Then the response status is 400
    And the response has the error "Dependency would create a cycle" for "dependsOn"

  Scenario: The API rejects a dependency that does not exist
    When I create through the API a task that depends on an unknown task
    Then the response status is 400
    And the response has the error "Dependency task not found" for "dependsOn"

  Scenario: Dragging a dependent task too early in the calendar stops at the earliest start
    Given today is "2026-12-18"
    And the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-14 | 2026-12-15 | Design     |
    When I switch to the Calendar view
    And I drag the task "Build" from "2026-12-14" to "2026-12-08"
    Then the task "Build" runs from "2026-12-12" to "2026-12-13"

  Scenario: The start edge of a dependent task cannot be dragged before the earliest start
    Given today is "2026-12-18"
    And the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-14 | 2026-12-15 | Design     |
    When I switch to the Calendar view
    And I drag the start of the task "Build" to "2026-12-08"
    Then the task "Build" runs from "2026-12-12" to "2026-12-15"
